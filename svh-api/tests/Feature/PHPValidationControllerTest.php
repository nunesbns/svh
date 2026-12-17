<?php

namespace Tests\Feature;

use Tests\TestCase;

class PHPValidationControllerTest extends TestCase
{
    protected function tearDown(): void
    {
        $overwritePath = base_path('pint-overwrite.json');
        if (file_exists($overwritePath)) {
            @unlink($overwritePath);
        }
        parent::tearDown();
    }

    public function test_format_code_uses_default_pint_config(): void
    {
        $code = "<?php\n\$a = [1,2,3];\n";
        
        $response = $this->withoutMiddleware()
            ->postJson('/api/v1/format-php', [
                'content' => $code
            ]);

        $response->assertStatus(200);
        
        // Ensure returning structure or formatted content
        $result = $response->json();
        
        // Laravel preset adds spaces in arrays: [1, 2, 3]
        $this->assertStringContainsString('1, 2, 3', $result['content'] ?? '');
    }

    public function test_format_code_keeps_empty_array_long_syntax(): void
    {
        $code = "<?php\n\$a = array();\n\$b = array(  );\n\$c = array('x' => array());\nif (empty(\$d)) { \$d = Array(); }\n";

        $response = $this->withoutMiddleware()
            ->postJson('/api/v1/format-php', [
                'content' => $code
            ]);

        $response->assertStatus(200);
        $content = $response->json('content') ?? '';

        $this->assertStringNotContainsString('[]', $content);
        $this->assertStringNotContainsString('__SVH_EMPTY_ARRAY__', $content);
        $this->assertStringContainsString('$a = array();', $content);
        $this->assertMatchesRegularExpression('/\$b\s+= array\(\);/', $content);
        $this->assertStringContainsString("array('x' => array())", $content);
        $this->assertStringContainsString('$d = array();', $content);
    }

    public function test_format_code_converts_short_arrays_to_long_syntax(): void
    {
        $code = "<?php\n\$a = [1, [2, 3]];\n\$b = [];\n[\$c, \$d] = \$a;\nlist(\$e, \$f) = \$a;\n\$g = \$a[0];\n";

        $response = $this->withoutMiddleware()
            ->postJson('/api/v1/format-php', [
                'content' => $code
            ]);

        $response->assertStatus(200);
        $content = $response->json('content') ?? '';

        $this->assertStringContainsString('array(1, array(2, 3))', $content);
        $this->assertMatchesRegularExpression('/\$b\s+= array\(\);/', $content);
        $this->assertStringContainsString('list($c, $d)', $content);
        $this->assertStringContainsString('list($e, $f)', $content);
        $this->assertStringContainsString('$a[0]', $content);
    }

    public function test_format_code_uses_overwrite_config(): void
    {
        // Create an overwrite config setting the preset to 'empty' (which applies no formatting by default)
        $overwriteConfig = [
            'preset' => 'empty'
        ];

        file_put_contents(base_path('pint-overwrite.json'), json_encode($overwriteConfig));

        $code = "<?php\n\$a = [1,2,3];\n";

        $response = $this->withoutMiddleware()
            ->postJson('/api/v1/format-php', [
                'content' => $code
            ]);

        $response->assertStatus(200);
        $result = $response->json();

        // Empty preset should NOT format array spaces
        $this->assertStringContainsString('1,2,3', $result['content'] ?? '');
    }

    public function test_format_code_handles_fatal_error_properly(): void
    {
        $code = "\$a = 1;\nunset(foo());\n\$b = 2;";

        $response = $this->withoutMiddleware()
            ->postJson('/api/v1/format-php', [
                'content' => $code
            ]);

        $response->assertStatus(200);
        $result = $response->json();

        $this->assertFalse($result['valid']);
        $this->assertStringContainsString("Can't use function return value in write context", $result['error']);
        $this->assertEquals(2, $result['line']);
    }

    public function test_validate_code_handles_fatal_error_properly(): void
    {
        $code = "\$a = 1;\nunset(foo());\n\$b = 2;";

        $response = $this->withoutMiddleware()
            ->postJson('/api/v1/validate-php', [
                'content' => $code
            ]);

        $response->assertStatus(200);
        $result = $response->json();

        $this->assertFalse($result['valid']);
        $this->assertStringContainsString("Can't use function return value in write context", $result['error']);
        $this->assertEquals(2, $result['line']);
    }
}
